import { gql } from '@apollo/client';

export const GET_ALL_FACILITY_TYPES = gql`
  query GetAllFacilityTypes {
    getAllFacilityTypes {
      status
      message
      statusCode
      data 
      error 
    }
  }
`;

export const GET_SERVICE_LINES = gql`
  query GetServiceLines {
    getServiceLines {
      status
      message
      statusCode
      data
      error
    }
  }
`;


